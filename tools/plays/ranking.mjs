export default async ({ press, wait, goal }) => {
  await press("Two newcomers join"); // each wins its only vote
  await goal("lucky", 5);
  await press("Rating minus doubt");
  await press("Next day: 100 votes");
  await wait(5);
  await press("Next day: 100 votes");
  await goal("earn", 10);
  await press("Run a script for Otto");
  await goal("script", 10);
  await press("One per browser"); // changes nothing
  await press("Ten per address");
  await press("One per account");
  await goal("stopped", 5);
};
