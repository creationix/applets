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

TV starts directly in Playground. Use a gamepad to play, Start or remote
Back to pause and the D-pad and A to select. On iPad, choose a mode from
the main menu and tap Pause while playing to return. Offline saves belong
to the local WebView. The online lobby opens the website in a browser.
