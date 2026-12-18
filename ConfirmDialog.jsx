import React,{createContext,useContext,useEffect,useRef,useState} from 'react'

const ConfirmContext=createContext(null)

export function useConfirm(){return useContext(ConfirmContext)}

export function ConfirmProvider({children}){
  const [request,setRequest]=useState(null)
  const dialog=useRef(null)
  const cancelButton=useRef(null)
  const pending=useRef(null)

  function ask(options){
    if(pending.current)return Promise.resolve(false)
    return new Promise(resolve=>{
      pending.current=resolve
      setRequest(options)
    })
  }

  useEffect(()=>{
    if(!request)return
    dialog.current.showModal()
    cancelButton.current?.focus()
  },[request])

  function finish(){
    const accepted=dialog.current.returnValue==='accept'
    const resolve=pending.current
    pending.current=null
    setRequest(null)
    resolve?.(accepted)
  }

  return <ConfirmContext.Provider value={ask}>
    {children}
    <dialog ref={dialog} className="confirm-dialog" aria-labelledby="confirmation-title"
      aria-describedby={request?.description?'confirmation-description':undefined} onClose={finish}
      onCancel={event=>{event.preventDefault();dialog.current.close('cancel')}}>
      {request&&<>
        <h2 id="confirmation-title">{request.title}</h2>
        {request.description&&<p id="confirmation-description">{request.description}</p>}
        <div className="confirm-actions">
          <button ref={cancelButton} onClick={()=>dialog.current.close('cancel')}>Cancelar</button>
          <button className={request.danger?'confirm-danger':'confirm-accept'} onClick={()=>dialog.current.close('accept')}>
            {request.action||'Confirmar'}
          </button>
        </div>
      </>}
    </dialog>
  </ConfirmContext.Provider>
}
