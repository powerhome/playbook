import React from "react"
import Icon from "../_icon"
import Body from "../../pb_body/_body"

const IconDefault = (props) => {
  return (
    <div>
      <Body text="map"/>
      <Icon
          fixedWidth 
          icon="map"
          {...props}
      />
      <Body text="image"/>
      <Icon
          fixedWidth 
          icon="image"
          {...props}
      />
      <Body text="person"/>
      <Icon
          fixedWidth 
          icon="person"
          {...props}
      />
      <Body text="link"/>
      <Icon
          fixedWidth 
          icon="link"
          {...props}
      />
      <Body text="list"/>
      <Icon
          fixedWidth 
          icon="list"
          {...props}
      />
      <Body text="radio"/>
      <Icon
          fixedWidth 
          icon="radio"
          {...props}
      />
      <Body text="table"/>
      <Icon
          fixedWidth 
          icon="table"
          {...props}
      />
      <Body text="user"/>
      <Icon
          fixedWidth 
          icon="user"
          {...props}
      />
      <Body text="filter"/>
      <Icon
          fixedWidth 
          icon="filter"
          {...props}
      />
    </div>
  )
}

export default IconDefault
