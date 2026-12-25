export default async ({ press, slide, goal }) => {
  await press("Send digest 1"); // Monday 9 am, with nothing held back
  await goal("locked");
  await slide("Hold back", 150); // one for each person who asks between 9 am and midnight
  await goal("through");
  await press("Send digest 2");
  await slide("Digest 2", 64); // Tuesday 8 am: a new day, and only 23 hours after the first
  await goal("burst");
  await press("Each email, after 24 hours");
  await goal("back");
};
