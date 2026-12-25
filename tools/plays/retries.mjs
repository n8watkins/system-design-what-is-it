export default async ({ press, flip, slide, goal }) => {
  await press("Take the server down");
  await goal("stuck", 40);
  await press("1, 2, 4, 8, and so on");
  await press("Take the server down");
  await goal("waves", 40);
  await flip("Make each wait a bit random");
  await press("Take the server down");
  await goal("back", 40);
  await slide("Give up after", 4);
  await press("Take the server down");
  await goal("gone", 40);
};
