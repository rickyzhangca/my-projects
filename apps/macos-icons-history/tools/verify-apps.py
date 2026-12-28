#!/usr/bin/env python3
"""Check that the icon files in a skeleton are Apple's own, for installers that came from outside
Apple (copies whose installer packages carry no signature of their own).

usage: verify-apps.py <full> <skeleton-root> [<bundle to leave out>...]
  full: the same packages' bundles extracted whole (every .app, and CoreTypes.bundle).
  bundles named to be left out are removed from the skeleton if they fail, instead of failing the
  whole installer: for one looked into by hand, whose icon is then simply not taken.

Since 10.5, Apple's bundles carry a code signature that seals Info.plist and every file in
Contents/Resources. For each bundle that holds a skeleton file, `codesign --verify` with the
requirement APPLE proves the bundle (icons included) is exactly what Apple signed; the
skeleton's copy of each file must then be byte-identical to the bundle's.

Prints one line per bundle that is not verified, then the totals:
  VERIFIED n / TESTSIGNED n / UNSIGNED n / UNCHECKED n / FAILED n
UNSIGNED bundles carry no signature at all (nothing to check either way); TESTSIGNED ones are
intact, but sealed with the test certificate of 10.5's betas, which does not lead to Apple's root
and so proves nothing about who made them (a release with any is "unverified"); FAILED ones carry a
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

full, skel, leave_out = sys.argv[1], sys.argv[2], sys.argv[3:]
# Apple's own signature. Bundles of 10.5–10.9 are signed by "Software Signing" (OU Apple Software)
# under Apple Root CA with certificates that expired in 2015, which today's "anchor apple" no longer
# matches; so the chain is also named explicitly. --no-strict accepts their version 1 resource
# envelopes, whose seal still covers Info.plist and every resource file (an edited icon or
# Info.plist still fails).
# The installer app in the base system of 10.11's first beta is signed as Apple handed it in to the Mac
# App Store: with a developer's certificate, of Apple's own team (K36BKF7T3D).
APPLE = ('=anchor apple or (anchor apple generic'
         ' and certificate root = H"611e5b662c593a08ff58d14ae22452d198df6c60"'
         ' and certificate leaf[subject.CN] = "Software Signing"'
         ' and certificate leaf[subject.OU] = "Apple Software")'
         ' or (anchor apple generic and certificate leaf[subject.OU] = K36BKF7T3D)')
# 10.5's betas: signed by "Generic Fake Apple Code Signer" under a self-signed CoreOS test root.
TEST = '=certificate root = H"e98f5cc5094d831d6f7dde25c0d6222126c864bf"'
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


def signed_by(path, requirement):
    """Whether the signature itself holds and meets the requirement, whatever the sealed files say:
    once codesign finds an odd file it stops there and never says whose signature it was."""
    return subprocess.run(['codesign', '--verify', '--no-strict', '--ignore-resources',
                           '-R', requirement, path], capture_output=True).returncode == 0


def leftover(path):
    """Whether only translated files of an app are here, with no Info.plist, code or signature
    (InkServer in a 10.5 beta, whose language packages outlived it): nothing of it is exported."""
    return not any(os.path.lexists(os.path.join(path, 'Contents', n)) for n in
                   ('Info.plist', 'Info-macos.plist', 'MacOS', '_CodeSignature', 'CodeResources'))


def check_at(b, path):
    if path.endswith('.app') and leftover(path):
        return b, 'UNSIGNED', '(only translated files: no Info.plist or code)'
    if borrows_code(path):
        return b, 'UNSIGNED', '(its code is a link to another bundle)'
    # A test signature counts as one only when it is not Apple's and names that exact certificate.
    test = not signed_by(path, APPLE) and signed_by(path, TEST)
    requirement, good = (TEST, 'TESTSIGNED') if test else (APPLE, 'VERIFIED')
    r = subprocess.run(['codesign', '--verify', '--no-strict', '-R', requirement, path],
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
        detail = subprocess.run(['codesign', '--verify', '--no-strict', '-vvvv', '-R', requirement, path],
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True).stdout
        problems = [l for l in detail.splitlines() if l.startswith('file ')]
        kinds = ('file added: ', 'file missing: ', 'file modified: ')
        odd = {k: [os.path.relpath(l[len(k):], os.path.realpath(path)) for l in problems if l.startswith(k)] for k in kinds}
        # A nested bundle's files are its own to answer for (checked as a bundle of their own).
        nested = lambda r: any(part.endswith(BUNDLE_EXT) for part in r.split('/')[:-1])
        odd = {k: [r for r in v if not nested(r)] for k, v in odd.items()}
        added = odd['file added: '] + odd['file missing: '] + odd['file modified: ']
        used = {os.path.relpath(r, b) for r in bundles[b]}
        # A translation's own copy of the icon, added by its language package, is not needed while a
        # sealed copy of the same name remains.
        sealed = {os.path.basename(u) for u in used - set(added)}
        critical = {u for u in used if critical_file(b, u) and
                    not ('.lproj/' in u and os.path.basename(u) in sealed)}
        if signed_by(path, requirement) and problems and all(l.startswith(kinds) for l in problems) and not critical & set(added):
            for u in used & set(added):   # not an icon file, and not verified: leave it out
                os.remove(os.path.join(skel, b, u))
                bundles[b].remove(os.path.join(b, u))
                removed.append(os.path.join(b, u))
            files_ok = all(os.path.exists(os.path.join(full, r)) and
                           filecmp.cmp(os.path.join(skel, r), os.path.join(full, r), shallow=False)
                           for r in bundles[b])
            if files_ok:
                short = lambda v: ", ".join(v[:3]) + (f" and {len(v) - 3} more" if len(v) > 3 else "")
                return b, good, '(' + '; '.join(f'{k[5:-2]}: {short(v)}' for k, v in odd.items() if v) + ')'
        return b, 'FAILED', msg
    for rel in bundles[b]:
        other = os.path.join(full, rel)
        if not os.path.exists(other) or not filecmp.cmp(os.path.join(skel, rel), other, shallow=False):
            return b, 'FAILED', f'skeleton copy differs: {rel}'
    return b, good, ''


removed = []
counts = {'VERIFIED': 0, 'TESTSIGNED': 0, 'THIRDPARTY': 0, 'UNSIGNED': 0, 'UNCHECKED': 0, 'LEFTOUT': 0, 'FAILED': 0}
with ThreadPoolExecutor(8) as pool:
    for b, status, msg in sorted(pool.map(check, sorted(bundles))):
        if status == 'FAILED' and b in leave_out:
            status = 'LEFTOUT'
            for rel in bundles[b]:
                os.remove(os.path.join(skel, rel))
                removed.append(rel)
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
