import {breathInput as form} from '../v020f/input.js?rev=2';
import {Session} from './score.mjs';
import {heart} from './pulse.js';

export function breathInput(){
 const x=new Session();
 x.heart=heart;
 return form(x);
}
