---
'@verajs/directives': patch
---

A bound `allow` keeps everyday features (`fullscreen`, `autoplay`, …) but drops each device feature (camera, microphone, geolocation, display-capture, usb, serial, hid, bluetooth, midi, speaker-selection, xr-spatial-tracking and the motion and light sensors) and each credential or privacy feature (payment, publickey-credentials-get/-create, identity-credentials-get, otp-credentials, clipboard-read, storage-access, local-fonts, idle-detection, window-management) unless the same `<iframe>` names it in a markup-written `data-vd-allow-devices`; each drop is reported (`bind-allow-dropped`). A value with nothing dropped is written as given. `attributionsrc` joins the refused bind targets.
