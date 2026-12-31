# TV 0.2.0 local

Build with Node 24, npm ci --ignore-scripts and npm run build. Run node session-regression.mjs. The Rollup output hook combines core/tv/shell.js, filter.js and clean.js with the compiled UI. Test the generated dist/tizenportal.js rather than the fragments.

The additional filters run on top-level Eporner documents when a launch payload or same-origin session card selects adblock. These are a reviewed subset from PC Lab 0.1.7, based on EasyList and ABP filters. No remote scriptlets or extension network APIs are required. The normal TizenBrew injection path is used. Early requests, parser-created resources and cross-origin frame contents may escape filtering. Counters describe intercepted calls and hidden elements, not downloaded bytes.

Compare the portal and video page logs for profile=adblock, source=launch then source=session and the [TV 0.2] counters. Check thumbnail preview, selection, first Play, pause, fullscreen and Back on real hardware. Local browser smoke tests do not establish TV performance.

This build retains the public URL of the existing module for future deployment. It is not a standalone offline TV installer.
