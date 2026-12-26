// Every game in the picker, in order. To add one, write a module like pong.js and list it here.
import * as pong from './pong.js';
import * as sword from './sword.js';
import * as hoops from './hoops.js';
import * as bowling from './bowling.js';
import * as boxing from './boxing.js';
import * as longboat from './longboat.js';
import * as geese from './geese.js';
import * as wall from './wall.js';

export const GAMES = { pong, sword, hoops, bowling, boxing, longboat, geese, wall };
