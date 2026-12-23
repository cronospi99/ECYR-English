const force = (g, cards) => g.p.evaluate(() => { const c = window.__sgt; const last = c.state.cards.filter((x) => !x.used).pop().id; c.setState((s) => ({ cards: s.cards.map((x) => (x.id === last ? { ...x, isTrap: false } : { ...x, used: true })), t1: { name: 'Los Cóndores', score: 2300 }, t2: { name: 'Team Galaxy', score: 1100 } })); });
const longest = (g) => g.p.evaluate(() => { const c = window.__sgt; const o = c.state.open; c.setState((s) => ({ cards: s.cards.map((x) => x.id === o ? { ...x, prompt: 'Rewrite with INVERSION: "If you had noticed the symptoms earlier, you would have seen a doctor sooner."', answer: 'UNLESS = "if not" ("Unless you rest, you won\'t recover"). EVEN IF = despite a condition ("Even if you feel fine, take the full course").' } : x) })); });
export default async ({ game, run }) => {
  await run('board', async () => {
    const g = await game('board', 1600, 900, 'gfx=high&clock=manual');
    await g.enter(); await g.step(0.85); await g.shot('01-warp'); await g.step(2.5); await g.wait(400); await g.shot('02-board');
    await g.p.hover('[data-cell="2-300"]', { force: true }); await g.step(0.6); await g.shot('03-hover');
    await g.tile(false); await g.step(0.5); await g.wait(400); await g.shot('04-pick'); await g.step(1.2); await g.wait(1800); await g.step(1); await g.shot('05-question');
    await g.p.click('.sgq-b.rev'); await g.wait(500); await g.step(1.1); await g.shot('06-suspense'); await g.wait(1000); await g.step(0.12); await g.shot('07-reveal');
    await g.step(1.2); await g.wait(600); await g.shot('08-answer'); await g.p.click('.sgq-b.t1'); await g.step(0.75); await g.wait(300); await g.shot('09-win1');
  });
  await run('trap', async () => {
    const g = await game('trap', 1600, 900, 'gfx=high&clock=manual'); await g.enter(); await g.step(2.5);
    await g.tile(false); await g.step(1.6); await g.wait(2100); await g.p.click('.sgq-b.t2'); await g.step(1.05); await g.wait(200); await g.shot('12-win2'); await g.step(3); await g.wait(400);
    await g.p.evaluate(() => window.__sgt.setState({ active: 2 }));
    await g.tile(true); await g.step(1.4); await g.wait(1500); await g.shot('13-trap'); await g.p.click('text=PLACE A BET'); await g.wait(300); await g.shot('14-bet'); await g.p.click('text=SPIN THE WHEEL'); await g.step(1.4); await g.wait(500); await g.shot('15-wheel'); await g.wait(4200); await g.step(0.9); await g.shot('17-result');
    await g.p.click('text=CONTINUE'); await g.step(2); await g.wait(500); await force(g);
    await g.step(0.5); await g.shot('18-lasttile'); await g.p.click('.sgt-tile', { force: true }); await g.step(1.5); await g.wait(2200); await g.p.click('text=NO POINTS'); await g.step(0.5); await g.shot('18-fail'); await g.wait(1900); await g.step(1.8); await g.wait(1900); await g.step(2); await g.shot('20-finale');
    await g.p.click('text=PLAY AGAIN'); await g.step(1.6); await g.wait(400); await g.shot('21-again');
  });
  await run('credit', async () => {
    const g = await game('credit', 1366, 768, 'gfx=high&clock=manual');
    await g.p.fill('[aria-label="Add a student to team 1"]', 'Valentina'); await g.p.keyboard.press('Enter'); await g.p.fill('[aria-label="Add a student to team 1"]', 'Santiago'); await g.p.keyboard.press('Enter'); await g.shot('00-cover');
    await g.enter(); await g.step(2.6); await g.tile(false); await g.step(1.6); await g.wait(1900); await g.p.click('.sgq-b.new'); await g.step(0.5); await g.wait(1300); await g.shot('01-swap');
    await g.p.evaluate(() => window.__sgt.setState({ timer: 4 })); await g.wait(1200); await g.step(0.4); await g.shot('02-hot'); await g.wait(4500); await g.step(0.15); await g.wait(200); await g.shot('03-timeup');
    await g.p.click('.sgq-b.t1'); await g.wait(300); await g.step(0.5); await g.wait(300); await g.shot('04-credit'); await g.p.click('text=Valentina'); await g.step(0.9); await g.wait(350); await g.shot('05-win'); 
  });
  await run('fate', async () => {
    const g = await game('fate', 1366, 768, 'gfx=high&clock=manual'); await g.enter(); await g.step(2.6);
    await g.p.selectOption('select >> nth=0', 'food'); await g.wait(900); await g.step(0.35); await g.shot('06-topic'); await g.step(2); await g.p.click('text=B2'); await g.wait(300); await g.step(2); await g.shot('07-level');
    await g.tile(true); await g.step(1.4); await g.wait(1200); await g.p.click('text=REVEAL YOUR FATE'); await g.wait(700); await g.step(1); await g.shot('08-fate'); await g.wait(1200); await g.step(0.7); await g.wait(400); await g.shot('09-fatedone');
  });
  for (const [n, w, h, q] of [['phone', 844, 390, 'gfx=low'], ['four3', 1024, 768, 'gfx=mid'], ['off', 1280, 720, 'gfx=off'], ['fullhd', 1920, 1080, 'gfx=mid']]) await run(n, async () => {
      const g = await game(n, w, h, q + '&clock=manual', n === 'phone'); const st = async (s) => { if (n !== 'off') await g.step(s); };
      await g.enter(); await st(2.8); await g.wait(400); await g.shot('02-board'); await g.tile(false); await st(1.6); await g.wait(1900); await longest(g); await g.wait(300); await st(0.3); await g.shot('05-question');
      await g.p.click('.sgq-b.rev'); await g.wait(1700); await st(1.8); await g.wait(500); await g.shot('08-answer'); await g.p.click('.sgq-b.t1'); await st(0.9); await g.wait(300); await g.shot('09-win'); await st(3); await g.wait(2000);
      if (n === 'fullhd') return; await force(g); await st(0.3); await g.p.click('.sgt-tile', { force: true }); await st(1.5); await g.wait(1800); await g.p.click('.sgq-b.t2'); await st(1.2); await g.wait(1900); await st(3); await g.wait(1700); await g.shot('19-finale');
  });
};
