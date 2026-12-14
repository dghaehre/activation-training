# Activation Club

A single-page typing drill made for Anna. The 20-word round mixes **activation** with **invitation**, **animation**, **adaptation**, **renovation**, and **navigation**. Type the prompted word and the round advances automatically. In Right to Left, start at the last letter of **activation** or **invitation** and work backwards. Next Letter reveals one letter at a time. The alarm intensifies every ten seconds, and at 40 seconds the current word starts fading and blurring.

Sound starts enabled and plays after your first keypress or tap. A background synth loop speeds up and gets more dissonant every ten seconds. A wrong character triggers a scream and screen shake. Correct words and round results play chimes. Use the Sound button to mute everything. Reduced-motion mode disables the shake and keeps the word readable.

The timer starts on your first character. Finish all 20 words before 50 seconds, or the round ends and reports how many words you completed. Scores are shareable, and your browser saves the fastest completed time. Accuracy counts correctly placed characters out of all characters entered, including mistakes you later fix.

## Preview and test

From the repository root, start a local server with `python3 -m http.server 8000` and open `http://localhost:8000/`. Run `npm test` with Node.js 20 or later to test the training logic. The site has no dependencies or build step.

## GitHub Pages

In the GitHub repository, go to **Settings → Pages**, choose **Deploy from a branch**, and select your publishing branch and **/ (root)**. All site asset paths are relative, so the page also works under the repository name.
