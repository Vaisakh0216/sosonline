// CommonJS entry for hosts (such as Hostinger's Node.js web apps) that load the
// entry file with require(). The app itself is an ES module.
import('./src/index.js').catch((err) => {
  console.error(err);
  process.exit(1);
});
