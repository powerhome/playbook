import React, { useState } from 'react'

import Filter from '../../pb_filter/_filter'
import Select from '../../pb_select/_select'
import TextInput from '../../pb_text_input/_text_input'
import useCollapsible from '../../pb_collapsible/useCollapsible'
import SectionSeparator from '../../pb_section_separator/_section_separator'
import Checkbox from '../../pb_checkbox/_checkbox'
import Flex from '../../pb_flex/_flex'
import Table from '../../pb_table/_table'
import Caption from '../../pb_caption/_caption'
import Icon from '../../pb_icon/_icon'

const people = [
  { name: 'Hera Syndulla', territory: 'A galaxy far far away, like really far away...', products: ['Insulation'] },
  { name: 'Kanan Jarrus', territory: 'USA', products: ['Siding', 'Roofing', 'Gutters'] },
  { name: 'C1-10P', territory: 'USA', products: ['Roofing'] },
  { name: 'Anakin Skywalker', territory: 'A galaxy far far away, like really far away...', products: ['Doors', 'Windows', 'Solar'] },
  { name: 'Leia Organa', territory: 'Canada', products: ['Windows', 'Doors'] },
  { name: 'Luke Skywalker', territory: 'Brazil', products: ['Solar', 'Roofing'] },
  { name: 'Padmé Amidala', territory: 'Philippines', products: ['Siding', 'Gutters'] },
  { name: 'Obi-Wan Kenobi', territory: 'USA', products: ['Windows', 'Siding'] },
  { name: 'Ahsoka Tano', territory: 'Canada', products: ['Insulation', 'Solar'] },
  { name: 'Boba Fett', territory: 'Brazil', products: ['Roofing', 'Gutters'] },
  { name: 'Mace Windu', territory: 'Philippines', products: ['Doors', 'Siding'] },
  { name: 'Grogu', territory: 'A galaxy far far away, like really far away...', products: ['Insulation'] },
  { name: 'Sabine Wren', territory: 'Canada', products: ['Solar', 'Doors'] },
  { name: 'C-3PO', territory: 'Brazil', products: ['Windows'] },
  { name: 'R2-D2', territory: 'Philippines', products: ['Doors', 'Gutters'] },
]

const FilterSidebar = (props) => {
  const [name, setName] = useState('')
  const [territory, setTerritory] = useState('')
  const [products, setProducts] = useState({})
  const [isCollapsed, setIsCollapsed] = useCollapsible(true)
  const [isProductsCollapsed, setIsProductsCollapsed] = useCollapsible(true)

  // Separate state for the second filter
  const [name2, setName2] = useState('')
  const [territory2, setTerritory2] = useState('')
  const [products2, setProducts2] = useState({})
  const [isProductsCollapsed2, setIsProductsCollapsed2] = useCollapsible(true)

  const handleUpdateName = ({ target }) => setName(target.value)
  const handleUpdateTerritory = ({ target }) => setTerritory(target.value)
  const handleCheckboxChange = ({ target }) => {
    setProducts(prev => ({
      ...prev,
      [target.name]: !prev[target.name],
    }))
  }

  const handleUpdateName2 = ({ target }) => setName2(target.value)
  const handleUpdateTerritory2 = ({ target }) => setTerritory2(target.value)
  const handleCheckboxChange2 = ({ target }) => {
    setProducts2(prev => ({
      ...prev,
      [target.name]: !prev[target.name],
    }))
  }

  const options = [
    { value: 'USA' },
    { value: 'Canada' },
    { value: 'Brazil' },
    { value: 'Philippines' },
    { value: 'A galaxy far far away, like really far away...' },
  ]

  const filteredPeople = people.filter((person) => {
    const matchesName = person.name.toLowerCase().includes(name.toLowerCase())
    const matchesTerritory = territory === '' ? true : person.territory === territory
    const matchesProducts = Object.values(products).every(product => !product)
      ? true
      : person.products.some(product => products[product])

    return matchesName && matchesTerritory && matchesProducts
  })

  const filteredPeople2 = people.filter((person) => {
    const matchesName = person.name.toLowerCase().includes(name2.toLowerCase())
    const matchesTerritory = territory2 === '' ? true : person.territory === territory2
    const matchesProducts = Object.values(products2).every(product => !product)
      ? true
      : person.products.some(product => products2[product])

    return matchesName && matchesTerritory && matchesProducts
  })

  return (
    <>
      <Caption text="Sidebar Filter with Collapsible side sections"/>
      <Flex>
        {/* FIRST FILTER: Original collapsible filter */}
        <Filter
            isCollapsed={isCollapsed}
            marginRight="xs"
            onCollapse={() => setIsCollapsed(!isCollapsed)}
            results={filteredPeople.length}
            sortOptions={{
            popularity: 'Popularity',
            manager_title: 'Manager\'s Title',
            manager_name: 'Manager\'s Name',
          }}
            sortValue={[{ name: 'popularity', dir: 'desc' }]}
            variant="sidebar"
            width="xs"
            {...props}
        >
          <Filter.Section collapsed={isCollapsed}
              headerText="Full Name"
          >
            <TextInput onChange={handleUpdateName}
                placeholder="Enter name"
                value={name}
                {...props}
            />
          </Filter.Section>

          <SectionSeparator />

          <Filter.Section collapsed={isCollapsed}
              collapsible
              headerText="Territory"
          >
            <Select blankSelection="Select One..."
                name="location"
                onChange={handleUpdateTerritory}
                options={options}
                {...props}
            />
          </Filter.Section>

          <SectionSeparator />

          <Filter.Section collapsed={isCollapsed}
              collapsible
              headerText="Products"
          >
            {['Doors', 'Windows', 'Siding'].map(product => (
              <div key={product}>
                <Checkbox marginBottom="sm"
                    name={product}
                    onChange={handleCheckboxChange}
                    text={product}
                />
              </div>
            ))}

            {!isProductsCollapsed && (
              <>
                {['Roofing', 'Gutters', 'Solar', 'Insulation'].map(product => (
                  <div key={product}>
                    <Checkbox checked={products[product]}
                        marginBottom="sm"
                        name={product}
                        onChange={handleCheckboxChange}
                        text={product}
                    />
                  </div>
                ))}
              </>
            )}

            <div onClick={() => setIsProductsCollapsed(!isProductsCollapsed)}>
              <Flex cursor="pointer"
                  marginBottom="sm"
              >
                <Caption color="link"
                    marginRight="xxs"
                    size="xs"
                    text={isProductsCollapsed ? 'Show More' : 'Show Less'}
                />
                <Icon icon={isProductsCollapsed ? 'chevron-down' : 'chevron-up'} />
              </Flex>
            </div>
          </Filter.Section>
        </Filter>

        <Table size="sm">
          <thead>
            <tr><th>Name</th><th>Territory</th><th>Products</th></tr>
          </thead>
          <tbody>
            {filteredPeople.map(person => (
              <tr key={person.name}>
                <td>{person.name}</td>
                <td>{person.territory}</td>
                <td>{person.products.join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Flex>

      <SectionSeparator />

      <Caption marginTop="md"
          text="Sidebar Filter with Non-collapsible side sections"
      />
      <Flex>
        {/* SECOND FILTER: Non-collapsible side sections */}
        <Filter
            marginRight="xs"
            results={filteredPeople2.length}
            sortOptions={{
            popularity: 'Popularity',
            manager_title: 'Manager\'s Title',
            manager_name: 'Manager\'s Name',
          }}
            sortValue={[{ name: 'popularity', dir: 'desc' }]}
            variant="sidebar"
            width="xs"
            {...props}
        >
          <Filter.Section collapsed={false}
              headerText="Full Name"
          >
            <TextInput onChange={handleUpdateName2}
                placeholder="Enter name"
                value={name2}
                {...props}
            />
          </Filter.Section>

          <SectionSeparator />

          <Filter.Section collapsed={false}
              headerText="Territory"
          >
            <Select blankSelection="Select One..."
                name="location"
                onChange={handleUpdateTerritory2}
                options={options}
                {...props}
            />
          </Filter.Section>

          <SectionSeparator />

          <Filter.Section collapsed={false}
              headerText="Products"
          >
            {['Doors', 'Windows', 'Siding'].map(product => (
              <div key={product}>
                <Checkbox checked={products2[product]}
                    marginBottom="sm"
                    name={product}
                    onChange={handleCheckboxChange2}
                    text={product}
                />
              </div>
            ))}

            {!isProductsCollapsed2 && (
              <>
                {['Roofing', 'Gutters', 'Solar', 'Insulation'].map(product => (
                  <div key={product}>
                    <Checkbox checked={products2[product]}
                        marginBottom="sm"
                        name={product}
                        onChange={handleCheckboxChange2}
                        text={product}
                    />
                  </div>
                ))}
              </>
            )}

            <div onClick={() => setIsProductsCollapsed2(!isProductsCollapsed2)}>
              <Flex cursor="pointer"
                  marginBottom="sm"
              >
                <Caption color="link"
                    marginRight="xxs"
                    size="xs"
                    text={isProductsCollapsed2 ? 'Show More' : 'Show Less'}
                />
                <Icon icon={isProductsCollapsed2 ? 'chevron-down' : 'chevron-up'} />
              </Flex>
            </div>
          </Filter.Section>
        </Filter>

        <Table size="sm">
          <thead>
            <tr><th>Name</th><th>Territory</th><th>Products</th></tr>
          </thead>
          <tbody>
            {filteredPeople2.map(person => (
              <tr key={person.name}>
                <td>{person.name}</td>
                <td>{person.territory}</td>
                <td>{person.products.join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Flex>
    </>
  )
}

export default FilterSidebar
