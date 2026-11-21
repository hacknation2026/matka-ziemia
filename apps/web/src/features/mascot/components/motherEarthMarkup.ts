// Ilustracja Matki Ziemi (SVG z zaakceptowanego projektu „Kropla”).
// Delikatna biała poświata (filtr fSticker, grupa #sticker), żeby postać nie zlewała się z mapą; MotherEarth włącza ją propem `sticker`.
// Liście, kwiaty, oczy i kontynenty dorysowuje animateMotherEarth().
export const MOTHER_EARTH_SVG = `
<defs>
<linearGradient id="gHair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2E7F5E"/><stop offset="1" stop-color="#1B4F40"/></linearGradient>
<linearGradient id="gHairF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3A9470"/><stop offset="1" stop-color="#226650"/></linearGradient>
<radialGradient id="gFace" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#E4A57A"/><stop offset=".7" stop-color="#CC8A5C"/><stop offset="1" stop-color="#B5703F"/></radialGradient>
<linearGradient id="gSkin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#DB9C6E"/><stop offset="1" stop-color="#B56E42"/></linearGradient>
<linearGradient id="gDress" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3F8A4C"/><stop offset="1" stop-color="#245A30"/></linearGradient>
<linearGradient id="gBodice" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4C9A57"/><stop offset="1" stop-color="#2F6B3A"/></linearGradient>
<radialGradient id="gOcean" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#58B9EA"/><stop offset=".6" stop-color="#3BA7E0"/><stop offset="1" stop-color="#1F6FA8"/></radialGradient>
<radialGradient id="gShade" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#9ED8F5" stop-opacity=".35"/><stop offset=".35" stop-color="#9ED8F5" stop-opacity="0"/><stop offset=".8" stop-color="#0A2A40" stop-opacity=".15"/><stop offset="1" stop-color="#0A2A40" stop-opacity=".5"/></radialGradient>
<radialGradient id="gBlush"><stop offset="0" stop-color="#F07F73" stop-opacity=".5"/><stop offset="1" stop-color="#F07F73" stop-opacity="0"/></radialGradient>
<radialGradient id="gBust" cx=".5" cy=".35" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<radialGradient id="gGlow"><stop offset="0" stop-color="#9FE3FF" stop-opacity=".55"/><stop offset="1" stop-color="#9FE3FF" stop-opacity="0"/></radialGradient>
<linearGradient id="gDrop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8FDBFF"/><stop offset="1" stop-color="#2386C8"/></linearGradient>
<clipPath id="cGlobe"><circle cx="300" cy="566" r="116"/></clipPath>
<path id="leaf" d="M0 0 C7 -8 7 -20 0 -30 C-7 -20 -7 -8 0 0Z"/>
<filter id="fSticker" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
<feMorphology in="SourceAlpha" operator="dilate" radius="3" result="grow"/>
<feGaussianBlur in="grow" stdDeviation="7" result="blur"/>
<feFlood flood-color="#ffffff" flood-opacity=".6"/>
<feComposite in2="blur" operator="in" result="glow"/>
<feMerge><feMergeNode in="glow"/><feMergeNode in="glow"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter>
</defs>
<ellipse cx="300" cy="808" rx="190" ry="14" fill="#1E3A22" opacity=".18"/>
<g id="sticker" filter="url(#fSticker)"><g id="whole">
<g id="backHair">
<path fill="url(#gHair)" d="M300 112 C214 112 168 166 166 240 C164 320 150 384 142 452 C132 532 156 604 124 684 C168 694 206 664 224 604 L376 604 C394 664 432 694 476 684 C444 604 468 532 458 452 C450 384 436 320 434 240 C432 166 386 112 300 112Z"/>
<g id="backLeaves"></g>
</g>
<path fill="url(#gDress)" d="M236 484 C200 560 172 690 136 812 C220 822 380 822 464 812 C428 690 400 560 364 484Z"/>
<path fill="none" stroke="#7BC24F" stroke-opacity=".28" stroke-width="3" stroke-linecap="round" d="M240 640 C232 700 222 760 206 806 M300 690 L300 812 M360 640 C368 700 378 760 394 806"/>
<g id="hem"></g>
<path fill="#B06A40" d="M280 268 L278 336 Q300 348 322 336 L320 268Z"/>
<path fill="url(#gSkin)" d="M278 322 C250 336 214 340 200 362 C190 378 192 398 198 414 L402 414 C408 398 410 378 400 362 C386 340 350 336 322 322Z"/>
<path fill="none" stroke="#9A5A33" stroke-opacity=".35" stroke-width="2" stroke-linecap="round" d="M250 352 Q270 360 288 356 M350 352 Q330 360 312 356"/>
<path fill="none" stroke="#F2B636" stroke-width="3" d="M262 334 Q300 372 338 334"/>
<use href="#leaf" transform="translate(300 356) rotate(180) scale(.55)" fill="#F2B636"/>
<path id="armL" fill="url(#gSkin)" d="M206 352 C180 364 164 398 160 440 C156 482 158 514 166 548 C174 582 188 608 198 630 L228 616 C218 590 204 562 200 534 C196 504 198 474 204 446 C210 420 220 404 236 394Z"/>
<path id="armR" fill="url(#gSkin)" d="M394 352 C420 364 436 398 440 440 C444 482 442 514 434 548 C426 582 412 608 402 630 L372 616 C382 590 396 562 400 534 C404 504 402 474 396 446 C390 420 380 404 364 394Z"/>
<path fill="url(#gBodice)" d="M188 412 C192 378 230 364 256 378 C276 390 290 408 300 422 C310 408 324 390 344 378 C370 364 408 378 412 412 C414 446 384 470 366 490 L234 490 C216 470 186 446 188 412Z"/>
<filter id="fSoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.5"/></filter><g filter="url(#fSoft)" opacity=".5"><path fill="none" stroke="#7A4024" stroke-width="7" stroke-linecap="round" d="M244 372 C268 378 288 398 298 416 M356 372 C332 378 312 398 302 416"/><path fill="#7A4024" d="M286 398 Q300 426 314 398 Q300 412 286 398Z"/></g><path fill="none" stroke="#8E5232" stroke-opacity=".55" stroke-width="1.6" stroke-linecap="round" d="M292 404 Q300 418 308 404"/><ellipse cx="252" cy="424" rx="52" ry="40" fill="url(#gBust)"/><ellipse cx="348" cy="424" rx="52" ry="40" fill="url(#gBust)"/>
<path fill="none" stroke="#1F4F2A" stroke-opacity=".35" stroke-width="2" d="M222 458 Q252 476 284 462 M378 458 Q348 476 316 462"/>
<g id="neckLeaves"></g>
<path fill="none" stroke="#3BA7E0" stroke-width="9" stroke-linecap="round" d="M232 486 Q300 470 368 486"/>
<circle cx="300" cy="566" r="132" fill="url(#gGlow)"/>
<circle cx="300" cy="566" r="116" fill="url(#gOcean)"/>
<g clip-path="url(#cGlobe)"><g id="lands"></g></g>
<circle cx="300" cy="566" r="116" fill="url(#gShade)"/>
<circle cx="300" cy="566" r="116" fill="none" stroke="#1F6FA8" stroke-opacity=".35" stroke-width="2"/>
<clipPath id="cLow"><rect x="0" y="500" width="600" height="320"/></clipPath>
<use href="#armL" clip-path="url(#cLow)"/><use href="#armR" clip-path="url(#cLow)"/>
<g id="handL" transform="translate(212 630) rotate(38) scale(1.15)">
<path fill="url(#gSkin)" d="M-18 -6 C-6 -22 22 -26 44 -20 C58 -16 60 -6 50 -2 C36 4 14 6 -6 10 C-16 10 -22 2 -18 -6Z"/>
<path fill="none" stroke="#9A5A33" stroke-opacity=".5" stroke-width="1.6" stroke-linecap="round" d="M14 -16 Q30 -18 44 -14 M10 -8 Q28 -10 46 -7"/>
</g>
<g id="handR" transform="translate(388 624) scale(-1 1) rotate(38) scale(1.15)">
<path fill="url(#gSkin)" d="M-18 -6 C-6 -22 22 -26 44 -20 C58 -16 60 -6 50 -2 C36 4 14 6 -6 10 C-16 10 -22 2 -18 -6Z"/>
<path fill="none" stroke="#9A5A33" stroke-opacity=".5" stroke-width="1.6" stroke-linecap="round" d="M14 -16 Q30 -18 44 -14 M10 -8 Q28 -10 46 -7"/>
</g>
<g id="head">
<path fill="url(#gFace)" d="M300 136 C346 136 366 172 366 216 C366 256 340 292 300 296 C260 292 234 256 234 216 C234 172 254 136 300 136Z"/>
<ellipse cx="256" cy="238" rx="22" ry="12" fill="url(#gBlush)"/><ellipse cx="344" cy="238" rx="20" ry="11" fill="url(#gBlush)"/>
<g id="eyes"></g>
<path fill="none" stroke="#3A2414" stroke-width="2.6" stroke-linecap="round" d="M250 194 Q268 182 290 189 M310 189 Q332 182 350 194"/>
<path fill="none" stroke="#9A5A33" stroke-opacity=".7" stroke-width="1.8" stroke-linecap="round" d="M301 214 Q299 232 293 242 Q299 247 306 244"/>
<g id="mouth">
<clipPath id="cMouth"><path id="mCav"/></clipPath>
<radialGradient id="gMouth" cx=".5" cy=".45" r=".65"><stop offset="0" stop-color="#140604"/><stop offset=".7" stop-color="#2A0C08"/><stop offset="1" stop-color="#5A2418"/></radialGradient><path id="mIn" fill="url(#gMouth)"/>
<g clip-path="url(#cMouth)"><path id="mTeeth" fill="#E9E3DD"/><ellipse id="mTongue" cx="300" rx="11" ry="5" fill="#D9685F"/></g>
<path id="lipU" fill="#B84A60"/>
<path id="lipL" fill="#CC6478"/>
<path id="mLine" fill="none" stroke="#7A2A3A" stroke-opacity=".6" stroke-width="1.1" stroke-linecap="round"/>
</g>
<path fill="url(#gHairF)" d="M300 126 C252 126 226 160 224 214 C222 262 214 304 204 352 C198 382 192 412 182 444 C204 432 222 402 232 372 C242 334 242 286 246 244 C250 196 266 160 300 148Z"/>
<path fill="url(#gHairF)" d="M300 126 C348 126 374 160 376 214 C378 262 386 304 396 352 C402 382 408 412 418 444 C396 432 378 402 368 372 C358 334 358 286 354 244 C350 196 334 160 300 148Z"/>
<path fill="none" stroke="#5DB585" stroke-opacity=".35" stroke-width="2" d="M286 140 C262 160 252 200 250 250 M314 140 C338 160 348 200 350 250"/>
<g id="frontLeaves"></g>
<g id="crown"></g>
</g>
</g>
<g id="drop"><path fill="url(#gDrop)" d="M0 -30 C10 -14 18 -4 18 8 C18 20 10 28 0 28 C-10 28 -18 20 -18 8 C-18 -4 -10 -14 0 -30Z"/><ellipse cx="-6" cy="6" rx="4" ry="7" fill="#fff" opacity=".7"/></g></g>
`;
