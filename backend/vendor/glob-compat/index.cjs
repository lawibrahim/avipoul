'use strict';

const { globSync, hasMagic } = require('glob-node');

function sync(pattern, options) {
  const normalizedPattern = typeof pattern === 'string' ? pattern.replace(/\\/g, '/') : pattern;
  return globSync(normalizedPattern, options);
}

module.exports = {
  sync,
  hasMagic,
};
