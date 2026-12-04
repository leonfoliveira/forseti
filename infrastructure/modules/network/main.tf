data "aws_availability_zones" "available" {
  state = "available"
}

locals {
  prefix = "${var.environment}-${var.name}"

  # Last /28 of the first public subnet.
  static_newbits = 28 - tonumber(split("/", var.public_subnet_cidrs[0])[1])
  static_cidr    = cidrsubnet(var.public_subnet_cidrs[0], local.static_newbits, pow(2, local.static_newbits) - 1)
}

resource "aws_vpc" "this" {
  cidr_block           = var.vpc_cidr
  enable_dns_support   = true
  enable_dns_hostnames = true

  tags = {
    Name = "${local.prefix}-vpc"
  }
}

resource "aws_internet_gateway" "this" {
  vpc_id = aws_vpc.this.id

  tags = {
    Name = "${local.prefix}-igw"
  }
}

resource "aws_subnet" "public" {
  count = 2

  vpc_id                  = aws_vpc.this.id
  cidr_block              = var.public_subnet_cidrs[count.index]
  availability_zone       = data.aws_availability_zones.available.names[count.index]
  map_public_ip_on_launch = true

  tags = {
    Name = "${local.prefix}-public-subnet-${count.index + 1}"
  }
}

resource "aws_subnet" "private" {
  count = 2

  vpc_id            = aws_vpc.this.id
  cidr_block        = var.private_subnet_cidrs[count.index]
  availability_zone = data.aws_availability_zones.available.names[count.index]

  tags = {
    Name = "${local.prefix}-private-subnet-${count.index + 1}"
  }
}

# AWS never auto-assigns addresses in this range, so hosts that need a fixed private IP can use it.
resource "aws_ec2_subnet_cidr_reservation" "static" {
  subnet_id        = aws_subnet.public[0].id
  cidr_block       = local.static_cidr
  reservation_type = "explicit"
  description      = "Fixed private IPs of ${local.prefix} hosts."
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.this.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.this.id
  }

  tags = {
    Name = "${local.prefix}-public-rt"
  }
}

resource "aws_route_table_association" "public" {
  count          = 2
  subnet_id      = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}

resource "aws_route_table" "private" {
  vpc_id = aws_vpc.this.id

  # Empty, so that Terraform also removes the former NAT gateway route.
  route = []

  tags = {
    Name = "${local.prefix}-private-rt"
  }
}

resource "aws_route_table_association" "private" {
  count          = 2
  subnet_id      = aws_subnet.private[count.index].id
  route_table_id = aws_route_table.private.id
}
