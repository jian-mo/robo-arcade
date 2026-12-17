import { createHash } from 'node:crypto'
import type { Plugin } from 'vite'

/** The pinned single-threaded MuJoCo distribution ships two Embind factories
 * that synthesize JS via new Function. Replace only those wrappers with
 * ordinary closures. Keep the native engine, converters, overload dispatch
 * and memory ownership rules. An upstream change MUST be reviewed first. */
export function staticBindings(): Plugin {
  return {
    name: 'mochi-static-embind',
    enforce: 'pre',
    transform(code, id) {
      if (!id.replaceAll('\\', '/').endsWith('/@mujoco/mujoco/mujoco.js')) return
      const digest = createHash('sha256').update(code).digest('hex')
      if (digest !== '1568ac2412e411a05a0f769dccefd7dead4bfaf50346bd04d654965a9d4daa14')
        this.error('MuJoCo loader changed. Review synchronous bindings before publishing.')
      function replace(start: string, end: string, body: string) {
        const from = code.indexOf(start)
        const to = code.indexOf(end, from)
        if (from < 0 || to <= from) throw Error('Missing Embind boundary ' + start)
        code = code.slice(0, from) + body + code.slice(to)
      }
      replace('function createJsInvoker(', 'function getRequiredArgCount(', '')
      replace(
        'var closureArgs=[humanName',
        'var heap32VectorToArray=',
        `
      const offset = isClassMethodFunc ? 1 : 2
      const invoke = function(...args){
        checkArgCount(args.length,minArgs,expectedArgCount,humanName,throwBindingError)
        const destructors=needsDestructorStack?[]:null
        const wired=[cppTargetFunc]
        for(let j=offset;j<argCount;j++){
          wired.push(argTypes[j].toWireType(destructors,j===1?this:args[j-2]))
        }
        const result=cppInvokerFunc(...wired)
        if(destructors) runDestructors(destructors)
        else for(let j=offset;j<argCount;j++){
          const release=argTypes[j].destructorFunction
          if(release!==null)release(wired[1+j-offset])
        }
        if(returns)return argTypes[0].fromWireType(result)
      }
      Object.defineProperty(invoke,'length',{value:expectedArgCount})
      return createNamedFunction(humanName,invoke)
    }
   `,
      )
      replace(
        'var functionBody=`return function (obj, func',
        'var functionName=`methodCaller',
        `
     const invokerFunction=function(obj,func,destructorsRef,ptr){
       const args=[]
       for(const ty of types){
         args.push(ty.readValueFromPointer(ptr))
         ptr+=ty.argPackAdvance
       }
       const result=kind===1?Reflect.construct(func,args):Reflect.apply(func,obj,args)
       if(!retType.isVoid)return emval_returnValue(retType,destructorsRef,result)
     }
   `,
      )
      if (/\b(?:eval|Function)\s*\(/.test(code))
        this.error('Unexpected dynamic code generation in engine loader')
      return { code, map: null }
    },
  }
}
