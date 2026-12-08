"""Double-chance eligibility shared by forecasts, history and evaluation."""
import numpy as np

def qualifies(probability, market):
    if market == '1X':
        return probability > .85
    if market == 'X2':
        return probability >= .875
    return False

def preferred_market(probabilities):
    p=np.asarray(probabilities)
    q=np.stack((1-p[...,2],1-p[...,0]),axis=-1)
    best=q.argmax(axis=-1)
    return np.where((best==1)&~qualifies(q[...,1],'X2')&qualifies(q[...,0],'1X'),0,best)
