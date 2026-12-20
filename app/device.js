// Use the headset hint while the browser checks its connected devices.
// A definitive capability result takes precedence over the browser name.
export function detectVR (browser, change) {
  const xr = browser.xr
  const headset = /OculusBrowser|Quest|PicoBrowser|Wolvic|Viveport|Firefox Reality/i.test(browser.userAgent)
  change(Boolean(headset && xr?.requestSession))
  if (xr?.requestSession && xr.isSessionSupported) {
    const check = async () => {
      try { change(await xr.isSessionSupported('immersive-vr')) }
      catch { change(false) }
    }
    xr.addEventListener?.('devicechange',check)
    return check()
  }
}

export function requestVR () {
  return navigator.xr.requestSession('immersive-vr', {
    requiredFeatures:['local-floor'], optionalFeatures:['bounded-floor']
  })
}
