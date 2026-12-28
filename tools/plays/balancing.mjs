export default async ({ press, wait, goal }) => {
  // One of four servers gets slow, and the balancer keeps taking turns.
  await press("Slow");
  await goal("tail", 40);

  // Leave it slow, and change only who gets the next one.
  await press("Least busy");
  await goal("route", 40);

  // Now it fails at once, so it always looks free.
  await press("Fails at once");
  await goal("sink", 40);

  // A patient check takes only the broken one out.
  await press("3 in a row");
  await wait(20);

  // One that acts on a single bad answer takes them all.
  await press("1 failure");
  await goal("eager", 60);
};
