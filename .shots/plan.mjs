export default async ({ game, run }) => {
  await run('desk', async () => {
    const g = await game('desk', 1600, 900, 'gfx=high&clock=manual');
    await g.shot('00-cover'); await g.enter(); await g.step(0.7); await g.shot('01-warp'); await g.step(2.5); await g.shot('02-board');
    await g.p.hover('[data-cell="2-300"]', { force: true }); await g.step(0.6); await g.shot('03-hover');
    await g.tile(false); await g.step(0.5); await g.shot('04-pick'); await g.step(1.2); await g.wait(1800); await g.step(1); await g.shot('05-question');
    await g.wait(1200); await g.p.click('.sgq-b.rev'); await g.wait(900); await g.step(1.1); await g.shot('06-suspense'); await g.wait(1000); await g.step(0.25); await g.shot('07-reveal');
    await g.step(1.2); await g.wait(600); await g.shot('08-answer'); await g.p.click('.sgq-b.t1'); await g.step(0.75); await g.wait(250); await g.shot('09-win1'); await g.step(0.5); await g.shot('10-win1b'); await g.step(3); await g.wait(1800); await g.shot('11-back');
    await g.tile(false); await g.step(1.6); await g.wait(2100); await g.p.click('.sgq-b.t2'); await g.step(1.05); await g.shot('12-win2'); await g.step(3); await g.wait(400);
    await g.tile(true); await g.step(1.4); await g.wait(1500); await g.shot('13-trap'); await g.p.click('text=PLACE A BET'); await g.wait(200); await g.shot('14-bet'); await g.p.click('text=SPIN THE WHEEL'); await g.step(1.6); await g.wait(300); await g.shot('15-wheel'); await g.step(2.6); await g.shot('16-wheelend'); await g.wait(5200); await g.step(0.9); await g.shot('17-result');
    await g.p.click('text=CONTINUE'); await g.step(2); await g.wait(500);
    await g.p.evaluate(() => { const c = window.__sgt; const last = c.state.cards.filter((x) => !x.used).pop().id; c.setState((s) => ({ cards: s.cards.map((x) => (x.id === last ? { ...x, isTrap: false } : { ...x, used: true })), t1: { name: 'Los Cóndores', score: 2300 }, t2: { name: 'Team Galaxy', score: 1700 } })); });
    await g.step(0.5); await g.shot('18-lasttile'); await g.p.click('.sgt-tile', { force: true }); await g.step(1.5); await g.wait(2200); await g.p.click('.sgq-b.t2'); await g.step(1.2); await g.wait(1900); await g.step(1.8); await g.wait(1900); await g.shot('19-finale'); await g.step(2); await g.shot('20-finale2');
    await g.p.click('text=PLAY AGAIN'); await g.step(1.6); await g.wait(400); await g.shot('21-again');
  });
};
