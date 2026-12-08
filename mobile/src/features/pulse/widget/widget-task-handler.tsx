import React from 'react'
import type { WidgetTaskHandlerProps } from 'react-native-android-widget'
import { loadWidgetSnapshot } from '../data-access/alert-store'
import { SondeWidget } from './PulseWidget'

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  const widgetInfo = props.widgetInfo
  if (widgetInfo.widgetName !== 'SondeWidget' && widgetInfo.widgetName !== 'PulseWidget') {
    return
  }

  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED': {
      const snapshot = loadWidgetSnapshot()
      props.renderWidget(<SondeWidget snapshot={snapshot} />)
      break
    }
    case 'WIDGET_DELETED':
    case 'WIDGET_CLICK':
      break
  }
}
