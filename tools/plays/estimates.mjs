export default async ({ press, slide, goal }) => {
  await slide("Your guess", 1.2); // 16 a second: 10,000 x 15 over 100,000 seconds, times 10
  await press("Check my guess");
  await goal("guess");
  await press("100×"); // the busiest second is 10 times busier than you said
  await goal("holds");
  await press("10×");
  await press("4,000 days");
  await goal("breaks");
  await press("400 days");
  await press("100,000"); // 10 times the mail, paid for by keeping it for 40 days
  await press("40 days");
  await goal("fits");
};
