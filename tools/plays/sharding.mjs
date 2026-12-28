export default async ({ press, slide, goal }) => {
  await press("Add a database"); // what's left after dividing: 80 of 100 move
  await goal("most", 20);
  await press("Ring, 24 points each");
  await press("Add a database");
  await goal("few", 20);
  await slide("Requests from the busy customer", 50);
  await press("Add a database");
  await goal("hot", 20);
  await slide("Split the busy customer into", 4);
  await goal("cool", 5);
};
