---
'@vera-components/menu': patch
---

In the `./kit` file, a submenu inside a submenu no longer hangs Chromium when it opens. A copy of the file needs the edit by hand, in four lines of `static styles`. Each is the first line of its rule; the line under it stays:

- `:host([popover]) :where(:host > [slot="trigger"], [popovertarget][aria-haspopup="menu"])::after,` becomes `:host([popover]) :where([data-vera-menu] > [slot="trigger"], [popovertarget][aria-haspopup="menu"])::after,`
- `:host([popover]) :where(:host > [slot="trigger"], [popovertarget][aria-haspopup="menu"]):dir(rtl)::after,` becomes `:host([popover]) :where([data-vera-menu] > [slot="trigger"], [popovertarget][aria-haspopup="menu"]):dir(rtl)::after,`
- `:where(:host([popover])) :where(:host > [slot="trigger"][data-vera-expanded], [popovertarget][data-vera-expanded]),` becomes `:where(:host([popover])) :where([data-vera-menu] > [slot="trigger"][data-vera-expanded], [popovertarget][data-vera-expanded]),`
- `:where(:host([popover])) :where(:host(:not([popover],[hidden]))),` becomes `:where(:host([popover])) :where([data-vera-menu]:not([popover],[hidden])),`

The first two are what hangs.
