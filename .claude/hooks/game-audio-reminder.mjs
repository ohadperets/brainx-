#!/usr/bin/env node
// UserPromptSubmit hook: when a prompt is about games, interactive UI, rewards, timers, animations,
// mobile UX or sound (English or Hebrew), inject the /game-audio requirements so they are applied
// without the user asking. Silent for unrelated prompts. Never blocks.
let input = '';
process.stdin.on('data', d => { input += d; });
process.stdin.on('end', () => {
  let prompt = '';
  try { prompt = JSON.parse(input).prompt || ''; } catch { prompt = input; }
  const re = /\b(game|games|activity|quiz|level|score|scoring|points|coins?|reward|achievement|badge|streak|leaderboard|timer|countdown|animation|transition|button|ui|ux|screen|gamif\w*|interactive|mobile|sound|audio|music|sfx)\b|משחק|פעילות|חידון|שלב|ניקוד|נקודות|פרס|הישג|רצף|טיימר|זמן|אנימציה|מעבר|כפתור|מסך|ממשק|מובייל|צליל|סאונד|מוזיקה|שמע/i;
  if (!re.test(prompt)) return;
  const context = [
    'BrainX audio requirement (/game-audio skill, mandatory): this request touches interactive BrainX features.',
    'Load the game-audio skill (.claude/skills/game-audio/SKILL.md) and include audio in the work: register games in GAME_REGISTRY (gameStart),',
    "playSound('correct'/'wrong') on answers, finishGame() for round end (pass puzzle:true for matching games), AudioManager.tick(secondsLeft) in countdown loops,",
    "points/streak/levelup for bonuses; never create AudioContext/Audio outside core/audio.js; add a row to docs/audio/AUDIT.md;",
    'run node tools/smoke.mjs (includes tools/audio-check.mjs). See the Definition of Done in CLAUDE.md.',
  ].join(' ');
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: context } }));
});
