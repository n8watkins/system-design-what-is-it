export default async ({ press, flip, slide, wait, goal }) => {
  await wait(4);
  await press("Hung");
  await goal("stuck", 30);
  await slide("Time limit", 4); // 0.7 seconds
  await goal("quick", 40);
  await slide("Time limit", 1); // 0.2 seconds
  await goal("cut", 20);
  await slide("Time limit", 6); // 2 seconds
  await flip("After 3 misses, stop asking for 10 seconds");
  await wait(15);
  await press("Fine");
  await goal("back", 40);
};
