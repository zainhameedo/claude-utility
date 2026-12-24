---
name: verify
description: Test a change end to end before calling it done. Use after building or changing a website, script, or Android app, and before any commit that claims something works.
---

# Verify

Use the thing the way its user would, fix what breaks, and repeat until a full pass is clean. If the project has its own verify skill or test suite, use that as well.

## Website
1. Serve the folder locally (`python -m http.server`) and open every changed page in a real browser. Opening the file directly can break data loading.
2. Check at desktop width (1280) and phone width (390): no console errors, no failed local requests, no sideways scrolling.
3. Follow every internal link on the changed pages and use each control (sliders, buttons, maps).
4. Take screenshots and look at them. Check that charts have data and text isn't clipped.
5. In a cloud session, a blocked CDN makes charts fail with errors like `d3 is not defined`. That's the sandbox, not the site: install the same libraries from npm outside the repo and have Playwright's `route` serve them in place of the CDN files.

## Script
1. Install its dependencies in a clean environment, using the README's own instructions.
2. Run it on real input, then open the output and check the contents, not just that a file exists.
3. Try one bad input and one repeat run.
4. If a site is blocked here, say so before writing code against it. Saved copies of real pages are a fallback, and the summary must say that's what was tested.

## Android app
1. Build it, install it on an emulator or a connected phone, and launch it.
2. Go through the main flow with a real file, rotate the screen, then close and reopen the app to check that state was kept.
3. Check `adb logcat` for crashes.

## Report
Say what you ran and what you saw, what you fixed, and what you couldn't check and why.
