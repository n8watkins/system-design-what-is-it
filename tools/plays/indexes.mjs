export default async ({ press, flip, slide, wait, goal }) => {
  await press("Ask"); // the gym's newest 20, from a small table with the right index
  await wait(3);
  await press("Everyone's newest 20");
  await press("Ask"); // reads all 1,000, and nobody would notice
  await wait(2);
  await slide("Rows in the table", 5); // 5 million
  await press("Ask");
  await goal("scan", 20);
  await flip("Index on time");
  await press("Ask");
  await goal("jump");
  await press("Everyone's page 5,000");
  await press("Ask");
  await wait(3);
  await press("Carry on from page 4,999");
  await press("Ask");
  await goal("deep");
  await flip("Index on app alone");
  await press("Add an email"); // four writes
  await wait(4);
  await flip("Index on app alone", false); // the longer index already starts with app
  await press("Add an email");
  await goal("spare");
};
