#!/usr/bin/env python3
"""Check that the icon files in a skeleton are Apple's own, for installers that came from outside
Apple (copies whose installer packages carry no signature of their own).

usage: verify-apps.py <full> <skeleton-root>
  full: the same packages' bundles extracted whole (every .app, and CoreTypes.bundle).

Since 10.5, Apple's bundles carry a code signature that seals Info.plist and every file in
Contents/Resources. For each bundle that holds a skeleton file, `codesign --verify` with the
requirement APPLE proves the bundle (icons included) is exactly what Apple signed; the
skeleton's copy of each file must then be byte-identical to the bundle's.

Prints one line per bundle that is not verified, then the totals:
  VERIFIED n / UNSIGNED n / UNCHECKED n / FAILED n
UNSIGNED bundles carry no signature at all (nothing to check either way); FAILED ones carry a
signature that does not hold, or a skeleton file that differs: any FAILED means a modified copy.
"""
import filecmp
import os
import plistlib
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

full, skel = sys.argv[1], sys.argv[2]
# Apple's own signature. Bundles of 10.5–10.9 are signed by "Software Signing" (OU Apple Software)
# under Apple Root CA with certificates that expired in 2015, which today's "anchor apple" no longer
# matches; so the chain is also named explicitly. --no-strict accepts their version 1 resource
# envelopes, whose seal still covers Info.plist and every resource file (an edited icon or
# Info.plist still fails).
APPLE = ('=anchor apple or (anchor apple generic'
         ' and certificate root = H"611e5b662c593a08ff58d14ae22452d198df6c60"'
         ' and certificate leaf[subject.CN] = "Software Signing"'
         ' and certificate leaf[subject.OU] = "Apple Software")')
BUNDLE_EXT = ('.app', '.bundle', '.framework', '.appex', '.plugin', '.prefPane')


def bundle_of(rel):
    """Innermost bundle directory (relative path) that contains rel, or None."""
    parts = rel.split('/')
    for i in range(len(parts) - 1, 0, -1):
        if parts[i - 1].endswith(BUNDLE_EXT):
            return '/'.join(parts[:i])
    return None


bundles, loose = {}, []
for dirpath, dirnames, filenames in os.walk(skel):
    for f in filenames:
        path = os.path.join(dirpath, f)
        if os.path.islink(path):
            continue
        rel = os.path.relpath(path, skel)
        b = bundle_of(rel)
        (bundles.setdefault(b, []) if b else loose).append(rel)


def third_party(b):
    """A bundle whose Info.plist names a bundle identifier outside com.apple (printer and scanner
    drivers on restore discs carry their makers' own signatures; nothing of theirs is exported)."""
    plist = os.path.join(full, b, "Contents", "Info.plist")
    try:
        with open(plist, "rb") as f:
            bid = str(plistlib.load(f).get("CFBundleIdentifier", ""))
    except Exception:
        return False
    return bool(bid) and not bid.startswith("com.apple.")


def critical_file(b, rel):
    """Whether rel (relative to bundle b) is a file an icon depends on."""
    name = os.path.basename(rel)
    if name in ('Info.plist', 'Info-macos.plist') or name.endswith('.car'):
        return True   # other .icns (document icons) are not exported: only the declared one counts
    icon = ''
    for i in ('Info.plist', 'Info-macos.plist'):
        try:
            with open(os.path.join(skel, b, 'Contents', i), 'rb') as f:
                icon = str(plistlib.load(f).get('CFBundleIconFile', '') or '')
            break
        except Exception:
            pass
    return bool(icon) and name in (icon, icon + '.icns', icon + '.tiff', icon + '.tif')


def legacy_copy(path):
    """Bundles signed for 10.5.0 keep their resource seal at Contents/CodeResources, where today's
    codesign no longer looks (it reports "invalid resource directory"). The signature's code
    directory still hashes that file, so a copy with the file moved, unchanged, to
    Contents/_CodeSignature/CodeResources verifies exactly as Apple signed it. Returns the copy's
    path (in a folder to remove), or None for bundles of the later layout."""
    old = os.path.join(path, 'Contents', 'CodeResources')
    if os.path.islink(old) or not os.path.isfile(old) or \
            os.path.exists(os.path.join(path, 'Contents', '_CodeSignature', 'CodeResources')):
        return None
    tmp = tempfile.mkdtemp(prefix='legacy-seal.')
    copy = os.path.join(tmp, os.path.basename(path))
    subprocess.run(['ditto', path, copy], check=True)
    # Some bundles are read-only (Leopard's DVD); the seal covers contents, not write permission.
    subprocess.run(['chmod', '-R', 'u+w', copy], check=True)
    os.makedirs(os.path.join(copy, 'Contents', '_CodeSignature'), exist_ok=True)
    os.rename(os.path.join(copy, 'Contents', 'CodeResources'),
              os.path.join(copy, 'Contents', '_CodeSignature', 'CodeResources'))
    return copy


def check(b):
    path = os.path.join(full, b)
    if os.path.isdir(path) and third_party(b):
        return b, 'THIRDPARTY', ''
    if not os.path.isdir(path):
        return b, 'UNCHECKED', 'not kept whole (outside the bundles verified)'
    copy = legacy_copy(path)
    if not copy:
        return check_at(b, path)
    try:
        b, status, msg = check_at(b, copy)
        return b, status, (msg + ' ' if msg else '') + '(10.5.0 seal location)'
    finally:
        shutil.rmtree(os.path.dirname(copy), ignore_errors=True)


def only_linked(path):
    """Whether the only signature is the placeholder the linker puts on arm64 code, which names no
    signer and seals no files: such a bundle (Script Editor's applet template in 11) was never signed."""
    if os.path.exists(os.path.join(path, 'Contents', '_CodeSignature')):
        return False
    info = subprocess.run(['codesign', '-dvv', path], capture_output=True, text=True).stderr
    return 'adhoc,linker-signed' in info and 'Sealed Resources=none' in info


def borrows_code(path):
    """Whether the bundle has no signature of its own and its executable, by a link, is another's:
    Tk's Wish in Git Gui (10.7's previews), where codesign would follow the link to the running
    Mac's own copy, or the app around it (VoiceOver Utility's cache builder), whose signature
    covers that app's Info.plist and not this one."""
    if os.path.exists(os.path.join(path, 'Contents', '_CodeSignature')):
        return False
    try:
        with open(os.path.join(path, 'Contents', 'Info.plist'), 'rb') as f:
            exe = os.path.join(path, 'Contents', 'MacOS', plistlib.load(f)['CFBundleExecutable'])
    except Exception:
        return False
    return not os.path.realpath(exe).startswith(os.path.realpath(path) + os.sep)


def check_at(b, path):
    if borrows_code(path):
        return b, 'UNSIGNED', '(its code is a link to another bundle)'
    r = subprocess.run(['codesign', '--verify', '--no-strict', '-R', APPLE, path],
                       capture_output=True, text=True)
    if r.returncode != 0:
        msg = ' '.join(r.stderr.split())
        if 'not signed at all' in msg or only_linked(path):
            return b, 'UNSIGNED', ''
        # Files outside the seal that the installer adds later (XProtect's rules in CoreTypes),
        # sealed files absent from the medium (CheckForOSX in 10.6's DVD installer), or sealed files
        # someone changed since (nibs in a used 10.5 system): codesign names each such file, so
        # every other file still matches the seal. Accept the bundle unless one of them is what an
        # icon depends on (Info.plist, the declared icon file, an icns or asset catalog); any other
        # of them the skeleton picked up (toolbar TIFFs) is removed from it, unverified.
        detail = subprocess.run(['codesign', '--verify', '--no-strict', '-vvvv', '-R', APPLE, path],
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True).stdout
        problems = [l for l in detail.splitlines() if l.startswith('file ')]
        kinds = ('file added: ', 'file missing: ', 'file modified: ')
        odd = {k: [os.path.relpath(l[len(k):], os.path.realpath(path)) for l in problems if l.startswith(k)] for k in kinds}
        # A nested bundle's files are its own to answer for (checked as a bundle of their own).
        nested = lambda r: any(part.endswith(BUNDLE_EXT) for part in r.split('/')[:-1])
        odd = {k: [r for r in v if not nested(r)] for k, v in odd.items()}
        added = odd['file added: '] + odd['file missing: '] + odd['file modified: ']
        used = {os.path.relpath(r, b) for r in bundles[b]}
        critical = {u for u in used if critical_file(b, u)}
        if problems and all(l.startswith(kinds) for l in problems) and not critical & set(added):
            for u in used & set(added):   # not an icon file, and not verified: leave it out
                os.remove(os.path.join(skel, b, u))
                bundles[b].remove(os.path.join(b, u))
                removed.append(os.path.join(b, u))
            files_ok = all(os.path.exists(os.path.join(full, r)) and
                           filecmp.cmp(os.path.join(skel, r), os.path.join(full, r), shallow=False)
                           for r in bundles[b])
            if files_ok:
                short = lambda v: ", ".join(v[:3]) + (f" and {len(v) - 3} more" if len(v) > 3 else "")
                return b, 'VERIFIED', '(' + '; '.join(f'{k[5:-2]}: {short(v)}' for k, v in odd.items() if v) + ')'
        return b, 'FAILED', msg
    for rel in bundles[b]:
        other = os.path.join(full, rel)
        if not os.path.exists(other) or not filecmp.cmp(os.path.join(skel, rel), other, shallow=False):
            return b, 'FAILED', f'skeleton copy differs: {rel}'
    return b, 'VERIFIED', ''


removed = []
counts = {'VERIFIED': 0, 'THIRDPARTY': 0, 'UNSIGNED': 0, 'UNCHECKED': 0, 'FAILED': 0}
with ThreadPoolExecutor(8) as pool:
    for b, status, msg in sorted(pool.map(check, sorted(bundles))):
        counts[status] += 1
        if status not in ('VERIFIED', 'THIRDPARTY') or msg:
            print(f'{status:8} {b}  {msg}'.rstrip())
for rel in sorted(loose):
    print(f'LOOSE    {rel}  (in no bundle; not checked)')
for k, v in counts.items():
    print(k, v)
# The audit reads this list (beside the skeleton root) to tell these from files never extracted.
with open(os.path.join(os.path.dirname(skel.rstrip('/')), 'unverified.txt'), 'w', encoding='utf-8',
          errors='surrogateescape') as f:
    f.writelines(r + '\n' for r in sorted(removed))
