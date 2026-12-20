# Offline device builds

Run `bun native/pack.js` at the repository root on ryze in a copy containing
`native`, `fly`, `libs`, `vendor`, `imgs`, `phone.js` and `update.js`.
Copy the resulting two HTML files from `dist/` into an otherwise empty
`web/` directory under a private staging directory on the Mac.
Run the small platform packaging steps with that directory's absolute path.

    bash native/android/build.sh /tmp/craft-package
    bash native/ios/build.sh /tmp/craft-package

Android uses the local Android debug signing identity. The iPad build
uses the Mac's Apple Development identity and matching wildcard profile.
Keep signed packages and provisioning files out of git and the public site.
Use adb to install Craft.apk and launch studio.roama.craft/.Main on TV.
Use xcrun devicectl to install Craft.app on provisioned iPads.

TV starts in a bundled menu. Play Solo, Star Hunt and Free Flight work
offline. Host Game, Join Game, Watch Game, Watch Nearby and Family
Games use the live Craft site in the same WebView. The TV package and
hosted pages share fly/tv.js. Deploy the web pages before installing the APK.
Online saves and accounts belong to the hosted origin. Offline saves stay
in the local WebView. Use the D-pad and A to select. Start submits a code
or pauses gameplay. Back exits watching or closes a menu. Right stick orbits
the host while watching in 3D, and R3 resets the camera.

On iPad, choose a mode from the main menu and tap Pause while playing to
return. Family Games opens in WKWebView and accepts guest login codes.
The Safari shortcut keeps full sign-in and existing browser saves accessible.
