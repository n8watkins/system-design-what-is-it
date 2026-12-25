export default async ({ press, flip, slide, wait, goal, sim }) => {
  const machine = (name) => sim.getByRole("button", { name: new RegExp(`^${name},`) }).click();
  await slide("Cut the cable", 2);
  await goal("two", 40);
  await press("Start again");
  await flip("A leader needs 3 votes of 5");
  await slide("Cut the cable", 2);
  await goal("one", 40);
  await press("Start again");
  await flip("Storage refuses an old term");
  await press("Freeze the leader");
  await wait(8); // long enough for the others to vote
  await press("Wake it up");
  await goal("late", 30);
  for (const name of ["C", "D", "E"]) await machine(name); // 2 of 5 are left
  await goal("none", 40);
};
