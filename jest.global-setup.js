// Node reads TZ once at process start, so setting it inside a test file is too late
// for date logic. Decision 8 counts the streak in the phone's time zone: pin Rome.
module.exports = async () => {
  process.env.TZ = 'Europe/Rome';
};
