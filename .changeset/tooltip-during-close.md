---
"@vera-components/tooltip": patch
"@vera-components/hover-card": patch
"@vera-components/menu": patch
"@verajs/hooks": patch
---

tooltip: the focus that a closing popover gives back to a trigger opens its tooltip once the close is over; Chromium threw "Invalid to show a popover during another show operation" to the page, and it stayed closed. menu, roving-focus: a closed menu with no item to reach is no longer warned of; it is said as it opens.
