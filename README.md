# Wingstats

![Node](https://img.shields.io/badge/Node-24.x-43853D?logo=node.js&logoColor=green)
![TypeScript](https://img.shields.io/badge/TypeScript-7.x-3178C6?logo=typescript&logoColor=blue)
![Vite](https://img.shields.io/badge/Vite-8.x-646CFF?logo=vite&logoColor=pruple)

Simple client-side app to compute probabilities and expected values for Wingspan dice strategies.

# Versioning

# 0.0.0

- initial release of the page including all dice rolling probabilities for all birds that have such powers
- correct i wasnt going to bother with versioning but the principle dev in me just wont let that happen, this is probably v0.4.2 or something silly tbh

# 1.0.0

- added 'What are the odds?' and 'Build your own' pages

# 1.0.1

- WATO condition AND tags wrap onto their own line on mobile

# 1.1.0

- Restructured rendering logic
- Corrected BYO page options
- Corrected Mississippi Kite and Blue Duck config
- Improved unit test coverage

# 1.1.1

- Update GitHub Actions to correct Node version

# 1.1.2

- WATO food conditions limited to one per food, removing duplicate and redundant conditions
- Removed the AND tags between WATO conditions
- BYO/WATO layout tweaking
- BYO match target always shown, but only editable for 'Match X within Y rolls'
- BYO tooltips for success counting, match target and iterating dice or rolls
- Log the running version to the browser console

## TODO

- Separate "Wingstats" page for 'drawing cards' probabilities, e.g. wingspan < 100cm or reset the birdtray for platform/star bird etc...  
- Point/Nest/Food distributions by habitat and all those things.  
- Playwright UI testing

# Important Blahblahs

- Everything 'Wingspan' related is wholly owned by Stonemeier Games. Great game much thankyous.
- Taken pretty big testing steps to ensure accuracy of everything produced stats-wise here; hopefully it's oll korrect.  
