'use strict';
/* ============================================================
   SETTINGS YOU CAN EDIT
   ============================================================
   YOUR TWO VOICE RECORDINGS
   1. Put your files in  assets/custom/  with these names:
        my-voice-1.mp3   and   my-voice-2.mp3      (.wav .m4a .ogg also work)
   2. Choose below when each one plays, then upload the game again.

   event:   'special'  special attack        'punch'   light punch
            'kick'     light kick            'heavy'   heavy punch, uppercut, high / low kick
            'hurt'     getting hit           'critical' counter hit
            'combo'    3 hits or more        'ko'      knocked out
            'win'      winning the match     'jump'    jumping
            'fightStart'  the word FIGHT!    'select'  picking a fighter
            'off'      never
   fighter: 'any', 'shadow' (Nadim), 'blaze' (Kayesh), 'titan' (Mahim),
            'dragon-queen' (Nadia), 'venom-queen' (Bilkis)
   volume:  0 to 1
   cooldown: shortest gap in seconds before the same recording can play again
   replaceShout: true = your recording replaces the game's own shout for that event
   ============================================================ */
window.DF_CONFIG={
 customAudio:[
  {file:'assets/custom/my-voice-1',event:'punch',fighter:'any',volume:1,cooldown:0.25,replaceShout:true},
  {file:'assets/custom/my-voice-2',event:'hurt',fighter:'any',volume:1,cooldown:0.25,replaceShout:true}
 ],
 /* null = the free public PeerJS service. To use your own server:
    {host:'example.com',port:443,path:'/',secure:true} */
 peerServer:null,
 /* Only needed if some mobile networks cannot connect. Add your TURN server, e.g.
    [{urls:'stun:stun.l.google.com:19302'},{urls:'turn:example.com:3478',username:'u',credential:'p'}] */
 iceServers:null
};
