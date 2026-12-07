'use strict';
// Keep the previous recorder entry point for existing callers.
process.argv.splice(2, 0, 'scope');
require('./record_topic_video.cjs');
