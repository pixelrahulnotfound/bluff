import { SpinnerInfinity } from 'spinners-react';
function LoadingScreen() {
  return (
    <div className="flex flex-col h-screen w-screen
     items-center pt-10 bg-amber-100 ">
      <img src="/uno.png" alt="Loading screen" className='w-70 h-200 w-200'/>
      <div className='mt-10'><SpinnerInfinity size={200} color='#fffff' /></div>
    </div>
  );
}
export default LoadingScreen