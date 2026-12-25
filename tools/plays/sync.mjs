export default async ({ press, flip, wait, goal }) => {
  await flip("Phone online", false);
  await press("Phone, time: 2 pm, edit");
  await press("Laptop, room: Hall, edit");
  await flip("Phone online"); // the laptop is newer, so the phone's 3 pm is lost
  await goal("lost", 20);
  await press("The last agreed copy");
  await flip("Phone online", false);
  await press("Phone, time: 2 pm, edit");
  await press("Laptop, room: Garden, edit");
  await flip("Phone online");
  await goal("both", 20);
  await press("Nothing");
  await press("Delete on the phone");
  await wait(4); // and it's back
  await press("What was deleted");
  await press("Delete on the phone");
  await goal("back", 20);
  await press("Add it again on the phone");
  await wait(4);
  await press("The last agreed copy");
  await flip("Phone online", false);
  await press("Phone, time: 2 pm, edit");
  await press("Laptop, time: 2 pm, edit");
  await flip("Phone online"); // both changed the time
  await wait(4);
  await press("Phone, time: 3 pm, keep");
  await goal("clash", 20);
};
