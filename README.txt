DESHI FIGHTER V5 - 1v1 arcade fighting game (plays in the browser)

Fighters: NADIM, KAYESH, MAHIM (male), NADIA, BILKIS (female).
Music: a calm track in the lobby and waiting room, a fighting track in the
arena. Browsers start sound only after your first tap or click. The MUSIC
button and the Settings slider control both.
Hard mode: the CPU blocks, dodges, counters and punishes your misses.
Reflections and material shine are drawn in 2D (an imitation, not true 3D
PBR). They are off when Settings -> Graphics is Low.

============================================================
 1. YOUR TWO VOICE RECORDINGS
============================================================
 Your two recordings are included:

     assets/custom/my-voice-1.wav     plays on a PUNCH
     assets/custom/my-voice-2.wav     plays when a fighter is HIT

 To swap one, replace the file (same name; .mp3 .m4a .ogg also work) and upload
 again. Silence before and after the sound is skipped automatically.

 Optional impact effects, NOT included: add these to assets/custom/ to hear them
     mixkit-boxing-punch-2051.wav      mixkit-boxer-getting-hit-2055.wav

 To change WHEN they play, edit config.js (the choices are listed inside it):
     {file:'assets/custom/my-voice-1', event:'special', fighter:'any',
      volume:1, cooldown:4, replaceShout:true}
   event   : special punch kick heavy hurt critical combo ko win jump
             fightStart select off
   fighter : any, shadow (Nadim), blaze (Kayesh), titan (Mahim),
             dragon-queen (Nadia), venom-queen (Bilkis)

 You can also pick event, fighter, volume and press TEST in the game under
 SETTINGS. That is remembered on YOUR device only. For your friends to hear
 the same thing, put the choice in config.js.

 The two never play on top of each other, and each waits "cooldown" seconds
 before repeating. In online rooms both players hear them (both load the
 files from the same uploaded game).

 You can record them with recorder.html (open the uploaded site's
 /recorder.html, needs https for the microphone).

 Fighter shouts (male / female): assets/voice/README.txt.

 Match sounds (replace a file with the same name to change it):
   assets/sfx/countdown.mp3      3, 2, 1
   assets/sfx/round-bell.mp3     FIGHT! and end of the match
   assets/sfx/victory-crowd.mp3  when you win
   assets/voice/male-special, male-ko, female-punch/kick/jump/special
                                 fighter shouts
 Your two recordings still play on punch and hit, so female-punch is only
 heard if you move my-voice-1 to another event.
 Sources (by file name): sfxmint, soundza, mixkit. Check their licence terms.

============================================================
 2. RUN AND PUBLISH
============================================================
 On your computer : open index.html (no build step, no install).
 Publish (free)   : upload ALL files and folders, index.html at the top level.
   Netlify      https://app.netlify.com/drop
   Cloudflare   Pages -> Create -> Upload assets
   GitHub Pages push to a repo -> Settings -> Pages
 Online rooms need the published https address.

============================================================
 3. CONTROLS
============================================================
                    Keyboard            Phone
 Move               A / D or arrows     Joystick
 Run                tap forward twice   flick forward twice (hold)
 Dodge back         tap back twice      flick back twice
 Jump / flip        W or Space (x2)     JUMP (x2)
 Block              S                   BLOCK or joystick down
 Punch combo        J                   PUNCH       (jab, cross, uppercut)
 Kick combo         K                   KICK        (side, high, low)
 Heavy punch        forward + J         forward + PUNCH
 High kick          forward + K         forward + KICK
 Uppercut           S + J               BLOCK + PUNCH
 Low kick           S + K               BLOCK + KICK
 Special            L                   * SPECIAL
 Air punch / dive   J / K in the air
 Pause              P or Esc            pause button

============================================================
 4. 1 VS 1 ROOM
============================================================
 One player: 1 VS 1 ROOM -> CREATE ROOM -> share the code or link.
 Friend    : open the link (or type the code) -> JOIN.
 In the waiting room both pick a fighter, the host picks the arena, both press
 READY. After a match: REMATCH (both) or CHANGE FIGHTER.
 If the connection drops the fight freezes and waits 20 seconds. A friend who
 refreshed the page can JOIN with the same code again and continue.

 The room creator's device runs the fight, so health and results are always
 the same for both. Keep the game on screen. The friend sees their attacks
 after one network round trip (ping is shown in the room).
 Both players must use V5 (refresh the page after you upload).

 Uses the free public PeerJS service to connect. Some mobile-data networks block
 direct connections. Wi-Fi usually works. If it does not, add a TURN server in
 config.js (iceServers).

============================================================
 5. FILES
============================================================
 index.html   page and menus          style.css   all styling
 config.js    YOUR settings           moves.js    fighters, poses, attacks, hitboxes
 rig.js       character drawing       stages.js   the 9 arenas and weather
 game.js      combat, physics, CPU    render.js   camera, lighting, shadows, HUD
 fx.js        particles and shake     audio.js    all sound
 input.js     keyboard and touch      lobby.js    menus and settings
 net.js       online rooms            vendor/     PeerJS 1.5.4 (MIT licence)
 tests/       automated checks

============================================================
 6. TESTS
============================================================
 Developers only (needs Node, Playwright and: npm i peer):
     cd tests && node game.test.js && node online.test.js && node audio.test.js
 Tested in headless Chromium on Linux, with two browsers on one machine and a
 local PeerJS server. NOT tested on: a real Android phone, Windows, Messenger's
 in-app browser, iPhone/Safari, or the public PeerJS service across the internet.
 Please try those yourself before sharing widely.
