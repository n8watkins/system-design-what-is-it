export default async ({ press, slide, wait, goal }) => {
  await slide("Keep a copy for", 5); //                      10 seconds
  await wait(4);
  await slide("Visitors a second", 60);
  await goal("pile", 60); //                                 the copy runs out, and everyone builds
  await press("One builds, others get the old copy");
  await goal("calm", 60);
  await slide("Keep a copy for", 7); //                      30 seconds
  await press("Change the price");
  await goal("old", 40);
  await slide("Keep a copy for", 2); //                      2 seconds
  await wait(5);
  await press("Change the price");
  await goal("short", 30);
};
