export default async ({ press, flip, slide, wait, goal, sim }) => {
  let saves = 0;
  const save = async () => {
    await press("Save something");
    saves++;
  };
  /** Waits until the table says that the newest save is saved. */
  const saved = () => sim.locator("table.rows tbody tr").filter({ hasText: new RegExp(`^${saves}saved`) }).waitFor();
  /** A save is on its way to the copies only for a moment. When a click comes too late for that, this tries again, as you would. */
  const until = async (g, step) => {
    for (let left = 6; ; left--) {
      await step();
      try {
        return await goal(g, 20);
      } catch (e) {
        if (!left) throw e;
      }
    }
  };

  // Read from the copy near you while it's a second behind.
  await slide("The copies are", 4);
  await press("Copy A");
  await until("stale", async () => {
    await save();
    await saved();
    await press("Read it back");
  });

  // Kill the main copy before the others have heard.
  await until("lost", async () => {
    await save();
    await saved();
    await press("Kill the main copy");
  });

  // Wait for a copy, and do it again.
  await flip("Wait for a copy before saying saved");
  await slide("The copies are", 3);
  await save();
  await saved();
  await until("kept", async () => {
    await save();
    await wait(1);
    await press("Kill the main copy");
  });

  // Cut the copies off.
  await slide("The copies are", 5);
  await save();
  await goal("hang", 30);
};
