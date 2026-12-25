export default async ({ press, wait, goal, page, sim }) => {
  /** Sets one of the two rows of 1, 2, 3. */
  const copies = (label, n) => sim.getByRole("group", { name: label }).getByRole("button", { name: String(n), exact: true }).click();
  /** Moves lunch, and waits until the app says it's saved. The first move is to 12:15, and each one after it is 15 minutes later. */
  let moves = 0;
  const move = async () => {
    await press("Move lunch");
    const min = ++moves * 15;
    const time = `${((Math.floor(min / 60) + 11) % 12) + 1}:${String(min % 60).padStart(2, "0")}`;
    await sim.locator("table.rows tbody tr").filter({ hasText: new RegExp(`^You${time} saved`) }).waitFor();
  };

  // One copy is enough for a save and for a read, so they can miss each other.
  // They do so only for a moment. So this part runs at the speed you'd see, and tries again if Sam was lucky.
  await page.evaluate(() => (SD.speed = 1));
  for (let left = 6; ; left--) {
    await move();
    await press("Let Sam check");
    try {
      await goal("old", 30);
      break;
    } catch (e) {
      if (!left) throw e;
    }
  }
  await page.evaluate(() => (SD.speed = 8));

  // 2 and 2 always share a copy, and still work without C.
  await press("Copy C is off");
  await copies("Copies a save needs", 2);
  await copies("Copies a read asks", 2);
  await move();
  await press("Let Sam check");
  await goal("sure", 20);

  // Cut off from the others, your side can't get 2.
  await press("The network is cut");
  await wait(1);
  await press("Move lunch");
  moves++;
  await goal("refused", 30);

  // Ask for less, and both sides answer. They just don't say the same.
  await copies("Copies a save needs", 1);
  await move();
  await press("Let Sam check");
  await goal("anyway", 20);
};
