---
'@vera-components/tag-input': patch
'@vera-components/otp-input': patch
---

A form reset that the page cancels (`preventDefault()` on the `reset` event) no longer acts as one. `<vera-tag-input>` keeps the message for a tag it refused, and `<vera-otp-input autosubmit>` still sends the code that was just completed, when the cancel comes before the event has passed the form's root.
