export default async ({ press, flip, wait, goal, sim }) => {
  /** Chooses the column that one app uses. */
  const app = (who, column) => sim.getByRole("group", { name: who }).getByRole("button", { name: column, exact: true }).click();
  await wait(3);
  await press("Rename in one go");
  await goal("broke", 10);
  await press("Start again");
  await press("Add full_name");
  await app("Shop writes", "both");
  await press("Copy the names");
  await wait(3);
  await app("Emails reads", "full_name");
  await app("Invoices reads", "full_name");
  await wait(3);
  await app("Shop writes", "full_name");
  await press("Drop name");
  await goal("clean", 15);
  await flip("Give the table an owner");
  await wait(3);
  await press("Rename in one go");
  await goal("owner", 15);
  await press("Take it down");
  await goal("down", 15);
  await press("Bring it back");
  await wait(4);
};
