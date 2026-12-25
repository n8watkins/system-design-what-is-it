export default async ({ press, flip, slide, wait, goal }) => {
  await press("Send a digest"); // no queue, so most of it is turned away
  await goal("lost", 30);
  await flip("Put a queue in front");
  await press("Send a digest");
  await goal("kept", 60);
  await slide("Steady arrivals", 40); // six workers can do 30
  await goal("behind", 60);
  await slide("Steady arrivals", 70);
  await slide("Workers", 10); // 50 a second, which is all the database has
  await wait(6);
  await slide("Workers", 11);
  await goal("flat", 60);
};
