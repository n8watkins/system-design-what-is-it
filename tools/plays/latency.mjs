export default async ({ press, slide, wait, goal }) => {
  const reading = async (rate) => {
    await slide("Requests a second", rate);
    await wait(6);
  };
  await reading(50);
  await slide("Requests a second", 95);
  await goal("curve", 20);
  await slide("Requests a second", 120);
  await goal("past", 30);
  await reading(90);
  await press("20% less work");
  await goal("cut", 20);
  await press("Nothing");
  await reading(75);
  await slide("Requests a second", 80);
  await goal("promise", 20);
};
