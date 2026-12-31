// Every game in the picker, in order. To add one, write a module like pong.js and list it here.
import * as pong from './pong.js';
import * as sword from './sword.js';
import * as hoops from './hoops.js';
import * as bowling from './bowling.js';
import * as boxing from './boxing.js';
import * as longboat from './longboat.js';
import * as geese from './geese.js';
import * as wall from './wall.js';

import * as coffee from './extras/coffee/index.js';
import * as books from './extras/books/index.js';
import * as swatter from './extras/swatter/index.js';
import * as fishing from './extras/fishing/index.js';
import * as pizza from './extras/pizza/index.js';
import * as archery from './extras/archery/index.js';
import * as curling from './extras/curling/index.js';
import * as defense from './extras/defense/index.js';
import * as cleanup from './extras/cleanup/index.js';
import * as plane from './extras/plane/index.js';

export const GAMES = { pong, sword, hoops, bowling, boxing, longboat, geese, wall,
  coffee, books, swatter, fishing, pizza, archery, curling, defense, cleanup, plane };
