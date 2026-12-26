/**
 * Whether this is a page shown inside an Android app (X's own browser, say): WebView marks its
 * user agent with `wv`. One that opens a Chrome Custom Tab is Chrome, and says nothing of the app.
 */
export const isAndroidWebView = (userAgent: string) =>
  /\bAndroid\b[^)]*;\s*wv\)/u.test(userAgent);
