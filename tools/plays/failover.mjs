export default async ({ press, slide, goal }) => {
  await slide("Leave after", 1);
  await press("Play the minute");
  await goal("twice", 90);
  await press("Flaky");
  await press("Play the minute");
  await goal("flap", 90);
  await slide("Leave after", 5);
  await press("Play the minute");
  await goal("calm", 90);
  await press("Down");
  await slide("Go back after", 5);
  await press("Play the minute");
  await goal("over", 90);
};
