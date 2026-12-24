export default async ({ press, flip, goal }) => {
  await press("The reply is lost");
  await press("Send the email");
  await goal("twice");
  await flip("Send a key with each request");
  await press("Send the email");
  await goal("once");
  await press("mailroom crashes after sending");
  await press("Send the email");
  await goal("gap");
};
