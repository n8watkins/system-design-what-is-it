export default async ({ press, slide, flip, wait, goal }) => {
  await wait(16);
  await press("1 min");
  await goal("noise", 10);
  await press("5 min");
  await slide("Alert after", 2);
  await goal("fifty", 10);
  await slide("Alert after", 3);
  await goal("miss", 10);
  await flip("Ask a second place too");
  await slide("Alert after", 1);
  await goal("quiet", 10);
};
