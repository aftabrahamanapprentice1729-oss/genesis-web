import katex from 'katex';
import 'katex/dist/katex.min.css';

export default function Equation({children}) {
  return <div className="equation" dangerouslySetInnerHTML={{__html:katex.renderToString(children,{displayMode:true,throwOnError:false,trust:false,output:'htmlAndMathml'})}}/>;
}
