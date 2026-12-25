export default async ({ press, goal }) => {
  const steps = async (order) => {
    for (const who of order) await press(`Step ${who}`);
  };
  await steps("ABABAB"); // both read 899 before either one writes
  await goal("both");
  await press("One statement");
  await steps("ABA");
  await goal("one");
  await press("A lock");
  await steps("A");
  await press("Crash A");
  await steps("B");
  await goal("stuck");
  await press("Start again");
  await steps("AA"); // A takes the lock and reads 899
  await press("Let 30 seconds pass");
  await steps("BBBB"); // the lock has run out, so B does all its work
  await steps("AA"); // A wakes up with its old number
  await goal("again");
};
